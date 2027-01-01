using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.AboutCast.Configuration;

public class PluginConfiguration : BasePluginConfiguration
{
	public string TmdbApiKey            { get; set; } = string.Empty;

	public string Language              { get; set; } = "en-US";

	public int    CacheMinutes          { get; set; } = 360;

	public bool   HideNativeFilmography { get; set; } = true;
}
