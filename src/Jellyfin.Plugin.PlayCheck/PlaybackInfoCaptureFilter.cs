using MediaBrowser.Controller.Net;
using MediaBrowser.Model.Dlna;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Jellyfin.Plugin.PlayCheck;

/// <summary>Records the device profile every client sends with POST /Items/{id}/PlaybackInfo.</summary>
public class PlaybackInfoCaptureFilter(ClientStore store, IAuthorizationContext authContext) : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        if (context.ActionDescriptor is ControllerActionDescriptor { ControllerName: "MediaInfo", ActionName: "GetPostedPlaybackInfo" })
        {
            // The body DTO lives in Jellyfin.Api, which plugins can't reference: find its DeviceProfile by type.
            var profile = context.ActionArguments.Values
                .SelectMany(v => v?.GetType().GetProperties().Where(p => p.PropertyType == typeof(DeviceProfile)).Select(p => p.GetValue(v)) ?? [])
                .OfType<DeviceProfile>()
                .FirstOrDefault();
            if (profile is not null)
            {
                var auth = await authContext.GetAuthorizationInfo(context.HttpContext).ConfigureAwait(false);
                store.Upsert(new ClientRecord(auth.DeviceId ?? string.Empty, auth.Device, auth.Client, auth.Version, auth.User?.Username, DateTime.UtcNow, "PlaybackInfo", profile));
            }
        }

        await next().ConfigureAwait(false);
    }
}
