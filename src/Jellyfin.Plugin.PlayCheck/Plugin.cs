using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;

namespace Jellyfin.Plugin.PlayCheck;

public class Plugin : BasePlugin<BasePluginConfiguration>, IHasWebPages
{
    public Plugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer)
        : base(applicationPaths, xmlSerializer)
    {
    }

    public override string Name => "PlayCheck";

    public override Guid Id => Guid.Parse("062ae9da-0f0e-4171-a191-040d1cd0ebd8");

    public override string Description => "Shows client media capabilities and whether an item direct plays or transcodes.";

    public IEnumerable<PluginPageInfo> GetPages() =>
    [
        new PluginPageInfo
        {
            Name = "PlayCheck",
            DisplayName = "PlayCheck clients",
            EmbeddedResourcePath = GetType().Namespace + ".Web.clients.html",
            EnableInMainMenu = true,
            MenuIcon = "devices"
        }
    ];
}
