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

    /// <summary>The plugin's browser modules; anonymous because the browser loads them via plain script tags and imports.</summary>
    [HttpGet("Web/{file:regex(^[[a-z0-9]]+\\.mjs$)}")]
    [AllowAnonymous]
    public ActionResult GetScript(string file)
    {
        var stream = GetType().Assembly.GetManifestResourceStream(GetType().Namespace + ".Web." + file);
        return stream is null ? NotFound() : File(stream, "text/javascript");
    }
}
