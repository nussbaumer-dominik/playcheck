// UI strings for PlayCheck. The language follows the Jellyfin web client (it sets <html lang>).
// To add a language, copy the `en` block and translate the values; missing keys fall back to English.

const strings = {
    en: {
        onDevice: 'On this device',
        checking: 'Checking…',
        'method.DirectPlay': 'Direct Play',
        'method.DirectStream': 'Direct Stream',
        'method.Transcode': 'Transcode',
        'summary.playsAsIs': 'Plays as is',
        'summary.remuxOnly': 'Only the container is repackaged',
        'summary.audioOnly': 'Audio only · video stays unchanged',
        'summary.videoConverted': 'Video is converted · audio stays unchanged',
        'summary.bothConverted': 'Video and audio are converted',
        'summary.burnIn': 'Subtitles are burned into the video',
        'summary.notAllowed': 'Needs transcoding, which is turned off for your account',
        'summary.unknownReason': 'The server gave no reason (e.g. bitrate limit)',
        'part.container': 'Container',
        'part.video': 'Video',
        'part.audio': 'Audio',
        'part.subtitle': 'Subtitles',
        'state.direct': 'Plays directly',
        'state.supported': 'Supported',
        'state.copied': 'Direct',
        'state.remuxed': 'Repackaged',
        'state.converted': 'Converted',
        'state.external': 'Separate · player renders',
        'state.burned': 'Burned in',
        'state.blocked': 'Transcoding not allowed',
        'reason.ContainerNotSupported': 'Container not supported',
        'reason.ContainerBitrateExceedsLimit': 'Bitrate above limit',
        'reason.VideoCodecNotSupported': 'Codec not supported',
        'reason.VideoProfileNotSupported': 'Profile not supported',
        'reason.VideoLevelNotSupported': 'Level too high',
        'reason.VideoResolutionNotSupported': 'Resolution too high',
        'reason.VideoBitDepthNotSupported': 'Bit depth not supported',
        'reason.VideoFramerateNotSupported': 'Frame rate not supported',
        'reason.VideoRangeTypeNotSupported': 'HDR format not supported',
        'reason.VideoCodecTagNotSupported': 'Codec tag not supported',
        'reason.VideoBitrateNotSupported': 'Bitrate too high',
        'reason.VideoRotationNotSupported': 'Rotation not supported',
        'reason.RefFramesNotSupported': 'Too many reference frames',
        'reason.AnamorphicVideoNotSupported': 'Anamorphic video not supported',
        'reason.InterlacedVideoNotSupported': 'Interlaced video not supported',
        'reason.UnknownVideoStreamInfo': 'Video stream info unknown',
        'reason.AudioCodecNotSupported': 'Codec not supported',
        'reason.AudioChannelsNotSupported': 'Too many channels',
        'reason.AudioProfileNotSupported': 'Profile not supported',
        'reason.AudioSampleRateNotSupported': 'Sample rate not supported',
        'reason.AudioBitDepthNotSupported': 'Bit depth not supported',
        'reason.AudioBitrateNotSupported': 'Bitrate too high',
        'reason.AudioIsExternal': 'External audio file',
        'reason.SecondaryAudioNotSupported': 'Secondary audio track not supported',
        'reason.UnknownAudioStreamInfo': 'Audio stream info unknown',
        'reason.SubtitleCodecNotSupported': 'Format not supported',
        'reason.StreamCountExceedsLimit': 'Too many streams',
        'reason.DirectPlayError': 'Direct play failed before',
        checkFailed: 'Check failed: {message}',
        notPlayable: 'Not playable: {code}',
        // dashboard
        title: 'What your clients can play',
        intro: 'Everything marked as converted is transcoded by the server for that client. Updated whenever a client opens or plays something.',
        legendDirect: 'Direct',
        legendConverted: 'Converted',
        'group.video': 'Video',
        'group.audio': 'Audio',
        'group.subtitles': 'Subtitles',
        'group.limits': 'Limits',
        containers: 'Containers',
        maxBitrate: 'Max bitrate',
        noLimit: 'No limit',
        burnIn: 'burn-in',
        codecLimits: 'Codec limits',
        noCodecLimits: 'No extra limits reported',
        whenConverted: 'When converted, gets',
        viewRaw: 'View raw device profile',
        hideRaw: 'Hide raw device profile',
        lastSeen: 'Last seen {time}',
        'source.PlaybackInfo': 'from playback',
        'source.Session capabilities': 'from session capabilities',
        upToLevel: 'up to level {level}',
        bitDepth: '{bits}-bit',
        progressiveOnly: 'progressive only',
        upToChannels: 'up to {channels} channels',
        upToResolution: 'up to {width}×{height}',
        noClients: 'No clients recorded yet. Open a movie or episode in a client (or play something), then reload this page.',
        loadFailed: 'Could not load clients: {message}',
        selfFailed: 'Could not register this browser: {message}'
    },
    de: {
        onDevice: 'Auf diesem Gerät',
        checking: 'Wird geprüft…',
        'method.DirectPlay': 'Direktwiedergabe',
        'method.DirectStream': 'Direktes Streaming',
        'method.Transcode': 'Transkodierung',
        'summary.playsAsIs': 'Wird unverändert abgespielt',
        'summary.remuxOnly': 'Nur der Container wird umgepackt',
        'summary.audioOnly': 'Nur Audio · Video bleibt unverändert',
        'summary.videoConverted': 'Video wird umgewandelt · Audio bleibt unverändert',
        'summary.bothConverted': 'Video und Audio werden umgewandelt',
        'summary.burnIn': 'Untertitel werden ins Video eingebrannt',
        'summary.notAllowed': 'Braucht Transkodierung, die für dein Konto deaktiviert ist',
        'summary.unknownReason': 'Der Server nennt keinen Grund (z. B. Bitratenlimit)',
        'part.container': 'Container',
        'part.video': 'Video',
        'part.audio': 'Audio',
        'part.subtitle': 'Untertitel',
        'state.direct': 'Direkt abspielbar',
        'state.supported': 'Unterstützt',
        'state.copied': 'Direkt',
        'state.remuxed': 'Umgepackt',
        'state.converted': 'Umgewandelt',
        'state.external': 'Separat · Player rendert',
        'state.burned': 'Eingebrannt',
        'state.blocked': 'Transkodierung nicht erlaubt',
        'reason.ContainerNotSupported': 'Container nicht unterstützt',
        'reason.ContainerBitrateExceedsLimit': 'Bitrate über dem Limit',
        'reason.VideoCodecNotSupported': 'Codec nicht unterstützt',
        'reason.VideoProfileNotSupported': 'Profil nicht unterstützt',
        'reason.VideoLevelNotSupported': 'Level zu hoch',
        'reason.VideoResolutionNotSupported': 'Auflösung zu hoch',
        'reason.VideoBitDepthNotSupported': 'Farbtiefe nicht unterstützt',
        'reason.VideoFramerateNotSupported': 'Bildrate nicht unterstützt',
        'reason.VideoRangeTypeNotSupported': 'HDR-Format nicht unterstützt',
        'reason.VideoCodecTagNotSupported': 'Codec-Tag nicht unterstützt',
        'reason.VideoBitrateNotSupported': 'Bitrate zu hoch',
        'reason.VideoRotationNotSupported': 'Rotation nicht unterstützt',
        'reason.RefFramesNotSupported': 'Zu viele Referenzbilder',
        'reason.AnamorphicVideoNotSupported': 'Anamorphes Video nicht unterstützt',
        'reason.InterlacedVideoNotSupported': 'Interlaced-Video nicht unterstützt',
        'reason.UnknownVideoStreamInfo': 'Videodaten unbekannt',
        'reason.AudioCodecNotSupported': 'Codec nicht unterstützt',
        'reason.AudioChannelsNotSupported': 'Zu viele Kanäle',
        'reason.AudioProfileNotSupported': 'Profil nicht unterstützt',
        'reason.AudioSampleRateNotSupported': 'Abtastrate nicht unterstützt',
        'reason.AudioBitDepthNotSupported': 'Bittiefe nicht unterstützt',
        'reason.AudioBitrateNotSupported': 'Bitrate zu hoch',
        'reason.AudioIsExternal': 'Externe Audiodatei',
        'reason.SecondaryAudioNotSupported': 'Zweite Tonspur nicht unterstützt',
        'reason.UnknownAudioStreamInfo': 'Audiodaten unbekannt',
        'reason.SubtitleCodecNotSupported': 'Format nicht unterstützt',
        'reason.StreamCountExceedsLimit': 'Zu viele Streams',
        'reason.DirectPlayError': 'Direktwiedergabe ist zuvor fehlgeschlagen',
        checkFailed: 'Prüfung fehlgeschlagen: {message}',
        notPlayable: 'Nicht abspielbar: {code}',
        title: 'Was deine Clients abspielen können',
        intro: 'Alles, was als umgewandelt markiert ist, transkodiert der Server für diesen Client. Wird aktualisiert, sobald ein Client etwas öffnet oder abspielt.',
        legendDirect: 'Direkt',
        legendConverted: 'Umgewandelt',
        'group.video': 'Video',
        'group.audio': 'Audio',
        'group.subtitles': 'Untertitel',
        'group.limits': 'Grenzen',
        containers: 'Container',
        maxBitrate: 'Max. Bitrate',
        noLimit: 'Kein Limit',
        burnIn: 'einbrennen',
        codecLimits: 'Codec-Grenzen',
        noCodecLimits: 'Keine weiteren Grenzen gemeldet',
        whenConverted: 'Bei Umwandlung',
        viewRaw: 'Rohes Geräteprofil anzeigen',
        hideRaw: 'Rohes Geräteprofil ausblenden',
        lastSeen: 'Zuletzt gesehen {time}',
        'source.PlaybackInfo': 'bei der Wiedergabe',
        'source.Session capabilities': 'aus den Sitzungsdaten',
        upToLevel: 'bis Level {level}',
        bitDepth: '{bits} Bit',
        progressiveOnly: 'nur progressiv',
        upToChannels: 'bis {channels} Kanäle',
        upToResolution: 'bis {width}×{height}',
        noClients: 'Noch keine Clients erfasst. Öffne einen Film oder eine Folge in einem Client (oder spiel etwas ab) und lade diese Seite neu.',
        loadFailed: 'Clients konnten nicht geladen werden: {message}',
        selfFailed: 'Dieser Browser konnte nicht erfasst werden: {message}'
    }
};

/** The UI locale, e.g. "de-AT", as set by the Jellyfin web client. */
export function locale() {
    return (typeof document !== 'undefined' && document.documentElement.lang)
        || (typeof navigator !== 'undefined' && navigator.language)
        || 'en';
}

export function t(key, vars = {}, lang = locale()) {
    const table = strings[lang.toLowerCase().split('-')[0]] || strings.en;
    const text = table[key] ?? strings.en[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ''));
}

export function relativeTime(date, lang = locale(), now = Date.now()) {
    const seconds = Math.round((new Date(date).getTime() - now) / 1000);
    const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
    const format = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
    for (const [unit, size] of units) {
        if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
    }
    return format.format(0, 'second');
}

export function bitrate(bps, lang = locale()) {
    return bps ? new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(bps / 1e6) + ' Mbps' : t('noLimit', {}, lang);
}

export const languages = Object.keys(strings);
export const keys = Object.keys(strings.en);
export const table = lang => strings[lang];
