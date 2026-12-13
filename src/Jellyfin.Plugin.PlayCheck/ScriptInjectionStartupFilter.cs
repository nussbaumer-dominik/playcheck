using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;

namespace Jellyfin.Plugin.PlayCheck;

/// <summary>Adds the PlayCheck script tag to the web client's index.html as it is served (no files are modified).</summary>
public class ScriptInjectionStartupFilter : IStartupFilter
{
    private const string Tag = "<script type=\"module\" src=\"../PlayCheck/Web/playcheck.mjs\"></script>";

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(InjectAsync);
        next(app);
    };

    internal static async Task InjectAsync(HttpContext ctx, RequestDelegate next)
    {
        var path = ctx.Request.Path.Value ?? string.Empty;
        if (!HttpMethods.IsGet(ctx.Request.Method)
            || !(path.EndsWith("/web/", StringComparison.OrdinalIgnoreCase) || path.EndsWith("/web/index.html", StringComparison.OrdinalIgnoreCase)))
        {
            await next(ctx).ConfigureAwait(false);
            return;
        }

        // Need the plain, full body: no compression, no 304 from a cached copy without the tag.
        ctx.Request.Headers.Remove("Accept-Encoding");
        ctx.Request.Headers.Remove("If-None-Match");
        ctx.Request.Headers.Remove("If-Modified-Since");

        var original = ctx.Response.Body;
        using var buffer = new MemoryStream();
        ctx.Response.Body = buffer;
        try
        {
            await next(ctx).ConfigureAwait(false);
        }
        finally
        {
            ctx.Response.Body = original;
        }

        var bytes = buffer.ToArray();
        if (ctx.Response.StatusCode == StatusCodes.Status200OK && ctx.Response.ContentType?.StartsWith("text/html", StringComparison.OrdinalIgnoreCase) == true)
        {
            var html = Encoding.UTF8.GetString(bytes);
            var end = html.LastIndexOf("</body>", StringComparison.OrdinalIgnoreCase);
            if (end >= 0 && !html.Contains(Tag, StringComparison.Ordinal))
            {
                bytes = Encoding.UTF8.GetBytes(html.Insert(end, Tag));
                ctx.Response.Headers.ETag = default;
                ctx.Response.Headers.LastModified = default;
            }
        }

        ctx.Response.ContentLength = bytes.Length;
        await original.WriteAsync(bytes).ConfigureAwait(false);
    }
}
