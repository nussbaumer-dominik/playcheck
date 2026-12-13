using MediaBrowser.Controller.Session;
using Microsoft.Extensions.Hosting;

namespace Jellyfin.Plugin.PlayCheck;

/// <summary>Records device profiles that clients report through session capabilities.</summary>
public class SessionCapabilityListener(ISessionManager sessionManager, ClientStore store) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        sessionManager.CapabilitiesChanged += OnCapabilitiesChanged;
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        sessionManager.CapabilitiesChanged -= OnCapabilitiesChanged;
        return Task.CompletedTask;
    }

    private void OnCapabilitiesChanged(object? sender, SessionEventArgs e)
    {
        var s = e.SessionInfo;
        if (s.Capabilities?.DeviceProfile is { } profile)
        {
            store.Upsert(new ClientRecord(s.DeviceId, s.DeviceName, s.Client, s.ApplicationVersion, s.UserName, DateTime.UtcNow, "Session capabilities", profile));
        }
    }
}
