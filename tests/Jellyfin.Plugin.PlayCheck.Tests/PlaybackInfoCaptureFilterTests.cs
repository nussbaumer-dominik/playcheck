using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Net;
using MediaBrowser.Model.Dlna;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace Jellyfin.Plugin.PlayCheck.Tests;

public sealed class PlaybackInfoCaptureFilterTests : IDisposable
{
    private readonly string _dir = Directory.CreateTempSubdirectory("playcheck").FullName;
    private readonly ClientStore _store;
    private readonly PlaybackInfoCaptureFilter _filter;

    public PlaybackInfoCaptureFilterTests()
    {
        var paths = new Mock<IApplicationPaths>();
        paths.Setup(p => p.DataPath).Returns(_dir);
        _store = new ClientStore(paths.Object, NullLogger<ClientStore>.Instance);
        var auth = new Mock<IAuthorizationContext>();
        auth.Setup(a => a.GetAuthorizationInfo(It.IsAny<HttpContext>()))
            .ReturnsAsync(new AuthorizationInfo { DeviceId = "tv-1", Device = "Living room", Client = "Android TV", Version = "0.19" });
        _filter = new PlaybackInfoCaptureFilter(_store, auth.Object);
    }

    public void Dispose() => Directory.Delete(_dir, true);

    // Stand-in for Jellyfin.Api's PlaybackInfoDto, which the filter finds by property type.
    private sealed class FakePlaybackInfoDto
    {
        public DeviceProfile? DeviceProfile { get; set; }
    }

    private async Task<bool> Run(string controller, string action, object? argument)
    {
        var actionContext = new ActionContext(new DefaultHttpContext(), new RouteData(), new ControllerActionDescriptor { ControllerName = controller, ActionName = action });
        var args = new Dictionary<string, object?> { ["itemId"] = Guid.NewGuid(), ["playbackInfoDto"] = argument };
        var context = new ActionExecutingContext(actionContext, [], args, new object());
        var called = false;
        await _filter.OnActionExecutionAsync(context, () =>
        {
            called = true;
            return Task.FromResult(new ActionExecutedContext(actionContext, [], new object()));
        });
        return called;
    }

    [Fact]
    public async Task Records_profile_sent_with_playback_info()
    {
        var profile = new DeviceProfile { MaxStreamingBitrate = 8_000_000 };

        Assert.True(await Run("MediaInfo", "GetPostedPlaybackInfo", new FakePlaybackInfoDto { DeviceProfile = profile }));

        var client = Assert.Single(_store.All);
        Assert.Equal("tv-1", client.DeviceId);
        Assert.Equal("Android TV", client.Client);
        Assert.Equal(8_000_000, client.Profile.MaxStreamingBitrate);
    }

    [Fact]
    public async Task Ignores_requests_without_profile()
    {
        Assert.True(await Run("MediaInfo", "GetPostedPlaybackInfo", new FakePlaybackInfoDto()));
        Assert.Empty(_store.All);
    }

    [Fact]
    public async Task Ignores_other_actions()
    {
        Assert.True(await Run("Items", "GetItems", new FakePlaybackInfoDto { DeviceProfile = new DeviceProfile() }));
        Assert.Empty(_store.All);
    }
}
