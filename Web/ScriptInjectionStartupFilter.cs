using System;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;

namespace Jellyfin.Plugin.AboutCast.Web;

public class PluginServiceRegistrator : IPluginServiceRegistrator
{
	public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
	{
		serviceCollection.AddTransient<IStartupFilter, ScriptInjectionStartupFilter>();
	}
}

public class ScriptInjectionStartupFilter : IStartupFilter
{
	public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next)
	{
		return app =>
		{
			app.UseMiddleware<IndexHtmlInjectionMiddleware>();
			next(app);
		};
	}
}

public class IndexHtmlInjectionMiddleware
{
	private readonly RequestDelegate _next;
	private const string ScriptTag = "<script src=\"../AboutCast/client.js\" defer></script>";

	public IndexHtmlInjectionMiddleware(RequestDelegate next)
	{
		_next = next;
	}

	public async Task InvokeAsync(HttpContext context)
	{
		var path = context.Request.Path.Value ?? string.Empty;

		// Only intercept index.html requests
		if (!path.EndsWith("/index.html", StringComparison.OrdinalIgnoreCase) &&
		    !path.Equals("/web/", StringComparison.OrdinalIgnoreCase) &&
		    !path.Equals("/", StringComparison.OrdinalIgnoreCase))
		{
			await _next(context);
			return;
		}

		// Disable gzip/brotli from downstream static files so we can rewrite plain HTML
		context.Request.Headers.Remove("Accept-Encoding");

		var originalBody = context.Response.Body;
		await using var bufferStream = new MemoryStream();
		context.Response.Body = bufferStream;

		try
		{
			await _next(context);

			bufferStream.Seek(0, SeekOrigin.Begin);
			var contentType = context.Response.ContentType ?? string.Empty;

			if (context.Response.StatusCode == 200 && contentType.Contains("text/html", StringComparison.OrdinalIgnoreCase))
			{
				using var reader = new StreamReader(bufferStream, Encoding.UTF8, leaveOpen: true);
				var html = await reader.ReadToEndAsync();

				if (html.Contains("</body>", StringComparison.OrdinalIgnoreCase) && !html.Contains("AboutCast/client.js", StringComparison.OrdinalIgnoreCase))
				{
					html = html.Replace("</body>", $"{ScriptTag}\n</body>", StringComparison.OrdinalIgnoreCase);
				}

				var modifiedBytes = Encoding.UTF8.GetBytes(html);
				context.Response.ContentLength = modifiedBytes.Length;
				context.Response.Body = originalBody;
				await originalBody.WriteAsync(modifiedBytes);
			}
			else
			{
				bufferStream.Seek(0, SeekOrigin.Begin);
				context.Response.Body = originalBody;
				await bufferStream.CopyToAsync(originalBody);
			}
		}
		finally
		{
			context.Response.Body = originalBody;
		}
	}
}
