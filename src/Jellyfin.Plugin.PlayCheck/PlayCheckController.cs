using System.Net.Mime;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.PlayCheck;

[ApiController]
[Route("PlayCheck")]
public class PlayCheckController(ClientStore store) : ControllerBase
{
    /// <summary>All known clients and their last reported device profile (admins only).</summary>
    [HttpGet("Clients")]
    [Authorize(Policy = "RequiresElevation")]
    public ContentResult GetClients() =>
        Content(JsonSerializer.Serialize(store.All, ClientStore.JsonOptions), MediaTypeNames.Application.Json);

    /// <summary>The detail-page script; anonymous because the browser loads it via a plain script tag.</summary>
    [HttpGet("ClientScript")]
    [AllowAnonymous]
    public FileStreamResult GetClientScript() =>
        File(GetType().Assembly.GetManifestResourceStream(GetType().Namespace + ".Web.playcheck.js")!, "application/javascript");
}
