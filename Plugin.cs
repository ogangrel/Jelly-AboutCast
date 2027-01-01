using System;
using System.Collections.Generic;
using Jellyfin.Plugin.AboutCast.Configuration;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.AboutCast;

public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
	public Plugin(
		IApplicationPaths applicationPaths,
		IXmlSerializer xmlSerializer,
		ILogger<Plugin> logger)
		: base(applicationPaths, xmlSerializer)
	{
		Instance = this;
		logger.LogInformation("AboutCast plugin loaded!");
	}

	public override string Name => "AboutCast";

	// Keep your existing UUID here (must match configPage.html)
	public override Guid Id => Guid.Parse("4c98c92e-d3dc-4fd1-8cfc-1fe90dbdd747");

	public override string Description => "Displays TMDb-style movie and TV filmographies on actor pages.";

	public static Plugin? Instance { get; private set; }

	public IEnumerable<PluginPageInfo> GetPages()
	{
		return new[]
		{
			new PluginPageInfo
			{
				Name = Name,
				EmbeddedResourcePath = $"{GetType().Namespace}.Configuration.configPage.html"
			}
		};
	}
}

