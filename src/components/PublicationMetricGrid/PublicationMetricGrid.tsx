import { memo } from 'react'
import Icon from '../Icon'
import { engagementSample, getAverageEngagement } from '../../lib/publicationAnalytics'
import type { PublicationRecord } from '../../types/publication'
import { metricText } from '../PublicationLibrary/metrics'

function PublicationMetricGrid({ records }: {records: PublicationRecord[]}) {
  const rated = engagementSample(records)
  const keys = ['views','engagement','saves','shares'] as const
  const icons = ['eye','heart','save','share'] as const
  return <div className="pub-metrics">
    {keys.map((key,index) => {
      const sample = key === 'engagement' ? rated : records.filter(record => Number.isFinite(record[key]))
      const value = key === 'engagement' ? getAverageEngagement(sample) : sample.reduce((sum,record) => sum + record[key],0)
      return <div key={key}>
        <Icon name={icons[index]} size={23}/>
        <span>{['Visualizaciones','Engagement medio','Guardados','Compartidos'][index]}</span>
        <strong>{sample.length ? metricText(value, key === 'engagement' ? ' %' : '') : '—'}</strong>
        {sample.length > 0 && sample.length < records.length && <small>{sample.length} de {records.length} con datos</small>}
      </div>
    })}
  </div>
}

export default memo(PublicationMetricGrid)
