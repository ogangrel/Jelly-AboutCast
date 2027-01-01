using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;
using Jellyfin.Data.Enums;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using MediaBrowser.Model.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.AboutCast.Api;

[ApiController]
[Authorize]
[Route("AboutCast")]
public class AboutCastController : ControllerBase
{
	private readonly ILibraryManager              _libraryManager;
	private readonly IHttpClientFactory           _httpClientFactory;
	private readonly IMemoryCache                 _cache;
	private readonly ILogger<AboutCastController> _logger;

	public AboutCastController(
		ILibraryManager              libraryManager,
		IHttpClientFactory           httpClientFactory,
		IMemoryCache                 cache,
		ILogger<AboutCastController> logger
	)
	{
		_libraryManager    = libraryManager;
		_httpClientFactory = httpClientFactory;
		_cache             = cache;
		_logger            = logger;
	}

	[HttpGet("client.js")]
	[AllowAnonymous]
	[Produces("application/javascript")]
	public IActionResult GetClientScript()
	{
		var assembly     = typeof(Plugin).Assembly;
		var resourceName = $"{assembly.GetName().Name}.Web.aboutcast.js";
		var stream       = assembly.GetManifestResourceStream(resourceName);

		if (stream is null)
		{
			return NotFound();
		}

		return File(stream, "application/javascript; charset=utf-8");
	}

	[HttpGet("images/tmdb.png")]
	[AllowAnonymous]
	[Produces("image/png")]
	public IActionResult GetTmdbLogo()
	{
		var assembly     = typeof(Plugin).Assembly;
		var resourceName = $"{assembly.GetName().Name}.Web.images.tmdb.png";
		var stream       = assembly.GetManifestResourceStream(resourceName);

		if (stream is null)
		{
			return NotFound();
		}

		return File(stream, "image/png");
	}

	[HttpGet("Credits/{personId:guid}")]
	[ProducesResponseType(StatusCodes.Status200OK)]
	[ProducesResponseType(StatusCodes.Status400BadRequest)]
	[ProducesResponseType(StatusCodes.Status404NotFound)]
	public async Task<ActionResult<FilmographyResponse>> GetCredits(
		[FromRoute] Guid personId,
		CancellationToken cancellationToken
	)
	{
		var config = Plugin.Instance?.Configuration;
		if (config is null || string.IsNullOrWhiteSpace(config.TmdbApiKey))
		{
			return BadRequest(new { error = "TMDb API key is not configured in AboutCast settings." });
		}

		var person = _libraryManager.GetItemById(personId) as Person;
		if (person is null)
		{
			return NotFound(new { error = "Actor not found." });
		}

		var cacheKey = $"aboutcast:{personId}:{config.Language}";
		if (_cache.TryGetValue(cacheKey, out FilmographyResponse? cached) && cached is not null)
		{
			cached.HideNativeFilmography = config.HideNativeFilmography;
			return Ok(cached);
		}

		var client       = _httpClientFactory.CreateClient();
		var tmdbPersonId = person.GetProviderId(MediaBrowser.Model.Entities.MetadataProvider.Tmdb);

		if (string.IsNullOrWhiteSpace(tmdbPersonId))
		{
			tmdbPersonId = await SearchTmdbPersonIdAsync(client, config.TmdbApiKey, person.Name, cancellationToken);
		}

		if (string.IsNullOrWhiteSpace(tmdbPersonId))
		{
			return NotFound(new { error = $"Could not match '{person.Name}' on TMDb." });
		}

		var url = "https://api.themoviedb.org/3/person/"
			+ $"{Uri.EscapeDataString(tmdbPersonId)}/combined_credits"
			+ $"?api_key={Uri.EscapeDataString(config.TmdbApiKey)}"
			+ $"&language={Uri.EscapeDataString(config.Language)}";
		var tmdbCredits = await client.GetFromJsonAsync<TmdbCombinedCredits>(url, cancellationToken);

		if (tmdbCredits?.Cast is null)
		{
			return Ok(new FilmographyResponse { TmdbPersonId = tmdbPersonId });
		}

		// Build lookup maps of local Movies and Series keyed by TMDb ID
		var localMovies = GetLocalTmdbMap(BaseItemKind.Movie);
		var localSeries = GetLocalTmdbMap(BaseItemKind.Series);

		var movies  = new List<CreditItem>();
		var tvShows = new List<CreditItem>();

		foreach (var raw in tmdbCredits.Cast)
		{
			var idStr   = raw.Id.ToString();
			var isMovie = string.Equals(raw.MediaType, "movie", StringComparison.OrdinalIgnoreCase);
			var isTv    = string.Equals(raw.MediaType, "tv", StringComparison.OrdinalIgnoreCase);

			if (!isMovie && !isTv)
			{
				continue;
			}

			Guid? localId = null;
			if (isMovie && localMovies.TryGetValue(idStr, out var mId))
			{
				localId = mId;
			}
			else if (isTv && localSeries.TryGetValue(idStr, out var sId))
			{
				localId = sId;
			}

			var releaseDate = isMovie ? raw.ReleaseDate : raw.FirstAirDate;
			var year        = (!string.IsNullOrEmpty(releaseDate) && releaseDate.Length >= 4) ? releaseDate[..4] : null;

			var credit = new CreditItem
			{
				TmdbId       = raw.Id,
				MediaType    = raw.MediaType ?? string.Empty,
				Title        = (isMovie ? raw.Title : raw.Name) ?? "Untitled",
				Character    = raw.Character ?? string.Empty,
				ReleaseDate  = releaseDate,
				Year         = year,
				PosterPath   = raw.PosterPath,
				VoteAverage  = raw.VoteAverage,
				Popularity   = raw.Popularity,
				EpisodeCount = raw.EpisodeCount,
				LocalItemId  = localId
			};

			if (isMovie)
			{
				movies.Add(credit);
			}
			else
			{
				tvShows.Add(credit);
			}
		}

		// Deduplicate & sort newest first (items without release dates at the top as upcoming, just like TMDb)
		var response = new FilmographyResponse
		{
			TmdbPersonId          = tmdbPersonId,
			ActorName             = person.Name,
			HideNativeFilmography = config.HideNativeFilmography,
			Movies                = DeduplicateAndSort(movies),
			TvShows               = DeduplicateAndSort(tvShows)
		};


		var ttl = TimeSpan.FromMinutes(Math.Max(5, config.CacheMinutes));
		_cache.Set(cacheKey, response, ttl);

		return Ok(response);
	}

	private Dictionary<string, Guid> GetLocalTmdbMap(BaseItemKind kind)
	{
		var items = _libraryManager.GetItemList(new InternalItemsQuery
		{
			IncludeItemTypes = new[] { kind },
			Recursive        = true
		});

		var map = new Dictionary<string, Guid>(StringComparer.OrdinalIgnoreCase);
		foreach (var item in items)
		{
			var tmdbId = item.GetProviderId(MediaBrowser.Model.Entities.MetadataProvider.Tmdb);
			if (!string.IsNullOrWhiteSpace(tmdbId) && !map.ContainsKey(tmdbId))
			{
				map[tmdbId] = item.Id;
			}
		}

		return map;
	}

	private static List<CreditItem> DeduplicateAndSort(List<CreditItem> items)
	{
		return items
			.GroupBy(x => x.TmdbId)
			.Select(g =>
			{
				var first = g.First();
				var roles = g.Select(x => x.Character).Where(c => !string.IsNullOrWhiteSpace(c)).Distinct();
				first.Character = string.Join(" / ", roles);
				return first;
			})
			.OrderByDescending(x => string.IsNullOrWhiteSpace(x.ReleaseDate))
			.ThenByDescending(x => x.ReleaseDate)
			.ToList();
	}

	private static async Task<string?> SearchTmdbPersonIdAsync(
		HttpClient client,
		string apiKey,
		string name,
		CancellationToken cancellationToken)
	{
		var searchUrl = "https://api.themoviedb.org/3/search/person"
			+ $"?api_key={Uri.EscapeDataString(apiKey)}"
			+ $"&query={Uri.EscapeDataString(name)}";
		var result    = await client.GetFromJsonAsync<TmdbPersonSearchResponse>(searchUrl, cancellationToken);
		return result?.Results?.FirstOrDefault()?.Id.ToString();
	}
}

public class FilmographyResponse
{
	public string           TmdbPersonId          { get; set; } = string.Empty;
	public string           ActorName             { get; set; } = string.Empty;
	public bool             HideNativeFilmography { get; set; }
	public List<CreditItem> Movies                { get; set; } = new();
	public List<CreditItem> TvShows               { get; set; } = new();
}

public class CreditItem
{
	public int     TmdbId       { get; set; }
	public string  MediaType    { get; set; } = string.Empty;
	public string  Title        { get; set; } = string.Empty;
	public string  Character    { get; set; } = string.Empty;
	public string? ReleaseDate  { get; set; }
	public string? Year         { get; set; }
	public string? PosterPath   { get; set; }
	public double  VoteAverage  { get; set; }
	public double  Popularity   { get; set; }
	public int?    EpisodeCount { get; set; }
	public Guid?   LocalItemId  { get; set; }
}

internal class TmdbCombinedCredits
{
	[JsonPropertyName("cast")] public List<TmdbCastEntry>? Cast { get; set; }
}

internal class TmdbCastEntry
{
	[JsonPropertyName("id")]             public int     Id           { get; set; }
	[JsonPropertyName("media_type")]     public string? MediaType    { get; set; }
	[JsonPropertyName("title")]          public string? Title        { get; set; }
	[JsonPropertyName("name")]           public string? Name         { get; set; }
	[JsonPropertyName("character")]      public string? Character    { get; set; }
	[JsonPropertyName("release_date")]   public string? ReleaseDate  { get; set; }
	[JsonPropertyName("first_air_date")] public string? FirstAirDate { get; set; }
	[JsonPropertyName("poster_path")]    public string? PosterPath   { get; set; }
	[JsonPropertyName("vote_average")]   public double  VoteAverage  { get; set; }
	[JsonPropertyName("popularity")]     public double  Popularity   { get; set; }
	[JsonPropertyName("episode_count")]  public int?    EpisodeCount { get; set; }
}

internal class TmdbPersonSearchResponse
{
	[JsonPropertyName("results")] public List<TmdbPersonSearchItem>? Results { get; set; }
}

internal class TmdbPersonSearchItem
{
	[JsonPropertyName("id")] public int Id { get; set; }
}
