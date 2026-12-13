using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.Json.Serialization;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Model.Dlna;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.PlayCheck;

public record ClientRecord(
    string DeviceId,
    string? DeviceName,
    string? Client,
    string? AppVersion,
    string? UserName,
    DateTime LastSeen,
    string Source,
    DeviceProfile Profile);

/// <summary>Last known device profile per device id, persisted to the server's data folder.</summary>
public class ClientStore
{
    public static readonly JsonSerializerOptions JsonOptions = new() { Converters = { new JsonStringEnumConverter() } };

    private readonly ConcurrentDictionary<string, ClientRecord> _clients;
    private readonly string _path;
    private readonly ILogger<ClientStore> _logger;
    private readonly Lock _saveLock = new();

    public ClientStore(IApplicationPaths paths, ILogger<ClientStore> logger)
    {
        _logger = logger;
        _path = Path.Combine(paths.DataPath, "playcheck", "clients.json");
        _clients = new ConcurrentDictionary<string, ClientRecord>(Load());
    }

    public IEnumerable<ClientRecord> All => _clients.Values.OrderByDescending(c => c.LastSeen);

    public void Upsert(ClientRecord record)
    {
        if (string.IsNullOrEmpty(record.DeviceId))
        {
            return;
        }

        _clients[record.DeviceId] = record;
        Save();
    }

    private Dictionary<string, ClientRecord> Load()
    {
        try
        {
            if (File.Exists(_path))
            {
                var list = JsonSerializer.Deserialize<List<ClientRecord>>(File.ReadAllText(_path), JsonOptions) ?? [];
                return list.ToDictionary(c => c.DeviceId);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "PlayCheck: could not read {Path}, starting empty", _path);
        }

        return [];
    }

    private void Save()
    {
        try
        {
            lock (_saveLock)
            {
                Directory.CreateDirectory(Path.GetDirectoryName(_path)!);
                var tmp = _path + ".tmp";
                File.WriteAllText(tmp, JsonSerializer.Serialize(_clients.Values.ToList(), JsonOptions));
                File.Move(tmp, _path, true);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "PlayCheck: could not save {Path}", _path);
        }
    }
}
