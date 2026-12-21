import { useI18n } from '../services/i18n';

export default function AnkleMobilityIllustration({ landing = false }: { landing?: boolean }) {
  const { t } = useI18n();
  return (
    <figure className="space-y-1">
      <img src="/assessment-visuals/ankle-mobility-breathing.webp" alt={t('ankleMobility.illustrationAlt')}
        width={1774} height={887} loading={landing ? 'eager' : 'lazy'} decoding="async" className="h-auto w-full rounded-md" />
      {!landing ? <figcaption className="text-sm leading-5 text-slate-700">{t('ankleMobility.illustrationCaption')}</figcaption> : null}
    </figure>
  );
}
