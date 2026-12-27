import { useI18n } from '../services/i18n';
import { isValidYouTubeEmbedUrl, toYouTubeEmbedUrl } from '../services/videoUtils';
import YouTubeEmbed from './YouTubeEmbed';

// Cross-origin iframe load/error signals do not establish playback. Keep the
// direct source discoverable on demand without loading a third-party API
// script in the origin that owns the app's local workout records.
export default function WallExerciseVideo({ title, url, fallbackUrl = '' }) {
  const { t } = useI18n();
  const embedUrl = toYouTubeEmbedUrl(url);
  const valid = isValidYouTubeEmbedUrl(embedUrl);
  const directSource = valid ? `https://www.youtube.com/watch?v=${new URL(embedUrl).pathname.split('/')[2]}` : '';
  return (
    <div className="space-y-1" data-wall-video-player>
      <YouTubeEmbed title={title} url={url} fallbackUrl={fallbackUrl} />
      {directSource && (
        <details className="text-sm text-slate-600" data-wall-video-help>
          <summary className="focus-ring min-h-11 w-fit cursor-pointer rounded-md py-3 font-medium">{t('detail.wallVideoHelp')}</summary>
          <a className="focus-ring inline-flex min-h-11 items-center font-semibold text-calm-800 underline underline-offset-4" href={directSource} target="_blank" rel="noopener noreferrer">
            {t('detail.wallVideoWatchSource')} {t('detail.supplementalVideoNewTab')}
          </a>
        </details>
      )}
    </div>
  );
}
