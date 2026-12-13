using MediaBrowser.Common.Configuration;
using MediaBrowser.Model.Dlna;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace Jellyfin.Plugin.PlayCheck.Tests;

public sealed class ClientStoreTests : IDisposable
{
    private readonly string _dir = Directory.CreateTempSubdirectory("playcheck").FullName;

    public void Dispose() => Directory.Delete(_dir, true);

    private ClientStore NewStore()
    {
        var paths = new Mock<IApplicationPaths>();
        paths.Setup(p => p.DataPath).Returns(_dir);
        return new ClientStore(paths.Object, NullLogger<ClientStore>.Instance);
    }

    private static ClientRecord Record(string deviceId, DateTime seen) => new(
        deviceId, "TV", "Android TV", "1.0", "alice", seen, "PlaybackInfo",
        new DeviceProfile { MaxStreamingBitrate = 20_000_000, DirectPlayProfiles = [new DirectPlayProfile { Container = "mkv", VideoCodec = "h264", Type = DlnaProfileType.Video }] });

    [Fact]
    public void Persists_and_reloads_profiles()
    {
        NewStore().Upsert(Record("tv", DateTime.UtcNow));

        var reloaded = Assert.Single(NewStore().All);
        Assert.Equal("tv", reloaded.DeviceId);
        Assert.Equal(20_000_000, reloaded.Profile.MaxStreamingBitrate);
        Assert.Equal("h264", reloaded.Profile.DirectPlayProfiles[0].VideoCodec);
    }

    [Fact]
    public void Keeps_latest_per_device_newest_first()
    {
        var store = NewStore();
        store.Upsert(Record("tv", DateTime.UtcNow.AddHours(-2)));
        store.Upsert(Record("phone", DateTime.UtcNow.AddHours(-1)));
        store.Upsert(Record("tv", DateTime.UtcNow));

        Assert.Equal(["tv", "phone"], store.All.Select(c => c.DeviceId));
    }

    [Fact]
    public void Ignores_records_without_device_id()
    {
        var store = NewStore();
        store.Upsert(Record(string.Empty, DateTime.UtcNow));

        Assert.Empty(store.All);
    }

    [Fact]
    public void Starts_empty_when_file_is_corrupt()
    {
        Directory.CreateDirectory(Path.Combine(_dir, "playcheck"));
        File.WriteAllText(Path.Combine(_dir, "playcheck", "clients.json"), "{not json");

        Assert.Empty(NewStore().All);
    }
}
