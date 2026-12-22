import { useI18n } from '../services/i18n';

export function AnkleMobilityMethod() {
  const { t } = useI18n();
  return (
    <>
      <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-700">
        {(['setup', 'touch', 'adjust', 'read'] as const).map((step) => (
          <li key={step}>{t(`ankleMobility.guide.${step}`)}</li>
        ))}
      </ol>
      <p className="text-sm font-semibold leading-6 text-slate-800">{t('ankleMobility.stop')}</p>
    </>
  );
}

export function AnkleMobilityReferences() {
  const { t } = useI18n();
  return (
    <details className="border-t border-calm-200">
      <summary className="focus-ring min-h-11 cursor-pointer rounded-md py-3 text-sm font-semibold text-calm-800">{t('ankleMobility.sources')}</summary>
      <div className="flex flex-wrap gap-x-3">
        {[
          ['https://pubmed.ncbi.nlm.nih.gov/11676731/', 'source'],
          ['https://pubmed.ncbi.nlm.nih.gov/25704110/', 'reliabilitySource'],
          ['https://sportsmedicine.tw/content/rehab/knee-osteoarthritis/', 'taiwanCueSource'],
          ['https://wwwq.moex.gov.tw/exam/wHandExamQandA_File.ashx?c=311&code=111020&q=1&s=22&t=Q', 'examSource'],
          ['https://www.bodytalkether.com/posts/ankle-mobility-squat-back-pain', 'kneelingSource'],
          ['https://www.tpta.org.tw/images/news/202603110509069EBFB2/%E7%89%A9%E7%90%86%E6%B2%BB%E7%99%8291-51%282%29-00%20%E8%AB%96%E6%96%87%E6%91%98%E8%A6%81%201.pdf#page=41', 'sprainResearchSource'],
          ['https://www.instagram.com/p/Dg9CIFhAvaA/', 'originalCoachSource'],
        ].map(([href, key]) => (
          <a key={href} href={href} target="_blank" rel="noreferrer"
            className="focus-ring inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-calm-800 underline underline-offset-4">
            {t(`ankleMobility.${key}`)}
          </a>
        ))}
      </div>
      <a href="https://www.youtube.com/watch?v=-pwlbTaqawA" target="_blank" rel="noopener noreferrer"
        aria-describedby="ankle-mobility-video-note"
        className="focus-ring inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-calm-800 underline underline-offset-4">
        {t('ankleMobility.videoSource')}
      </a>
      <p id="ankle-mobility-video-note" className="pb-2 text-sm leading-6 text-slate-700">{t('ankleMobility.videoSourceNote')}</p>
    </details>
  );
}
