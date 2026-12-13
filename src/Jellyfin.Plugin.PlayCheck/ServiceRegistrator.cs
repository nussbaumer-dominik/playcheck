using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

namespace Jellyfin.Plugin.PlayCheck;

public class ServiceRegistrator : IPluginServiceRegistrator
{
    public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
    {
        serviceCollection.AddSingleton<ClientStore>();
        serviceCollection.AddHostedService<SessionCapabilityListener>();
        serviceCollection.AddTransient<IStartupFilter, ScriptInjectionStartupFilter>();
        serviceCollection.Configure<MvcOptions>(o => o.Filters.Add<PlaybackInfoCaptureFilter>());
    }
}
