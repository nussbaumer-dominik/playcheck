using System.Text;
using Microsoft.AspNetCore.Http;
using Xunit;

namespace Jellyfin.Plugin.PlayCheck.Tests;

public class ScriptInjectionTests
{
    private const string Page = "<html><body><div>app</div></body></html>";

    private static async Task<(string Body, HttpContext Ctx)> Serve(string path, string body, string contentType = "text/html", string? sentEncoding = null)
    {
        var ctx = new DefaultHttpContext();
        ctx.Request.Method = "GET";
        ctx.Request.Path = path;
        ctx.Request.Headers.AcceptEncoding = "gzip";
        ctx.Request.Headers.IfNoneMatch = "\"abc\"";
        var output = new MemoryStream();
        ctx.Response.Body = output;

        await ScriptInjectionStartupFilter.InjectAsync(ctx, async c =>
        {
            sentEncoding = c.Request.Headers.AcceptEncoding;
            c.Response.ContentType = contentType;
            await c.Response.WriteAsync(body);
        });

        ctx.Items["sentEncoding"] = sentEncoding;
        return (Encoding.UTF8.GetString(output.ToArray()), ctx);
    }

    [Theory]
    [InlineData("/web/")]
    [InlineData("/web/index.html")]
    [InlineData("/jellyfin/web/index.html")]
    public async Task Injects_script_before_body_end(string path)
    {
        var (body, ctx) = await Serve(path, Page);

        Assert.Equal("<html><body><div>app</div><script type=\"module\" src=\"../PlayCheck/Web/playcheck.mjs\"></script></body></html>", body);
        Assert.Equal(Encoding.UTF8.GetByteCount(body), ctx.Response.ContentLength);
    }

    [Fact]
    public async Task Asks_for_uncompressed_uncached_page()
    {
        var (_, ctx) = await Serve("/web/", Page);

        Assert.True(string.IsNullOrEmpty(ctx.Items["sentEncoding"] as string));
        Assert.False(ctx.Request.Headers.ContainsKey("If-None-Match"));
    }

    [Fact]
    public async Task Does_not_inject_twice()
    {
        var once = (await Serve("/web/", Page)).Body;
        var twice = (await Serve("/web/", once)).Body;

        Assert.Equal(once, twice);
    }

    [Theory]
    [InlineData("/web/main.jellyfin.bundle.js", "text/html")]
    [InlineData("/web/", "application/json")]
    public async Task Leaves_other_responses_alone(string path, string contentType)
    {
        var (body, _) = await Serve(path, Page, contentType);

        Assert.Equal(Page, body);
    }
}
