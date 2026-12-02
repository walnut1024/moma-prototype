const paths = {
  trend: 'M2.5 3v10.5H13.5 M4.5 10l3-3 2.2 1.5 3.8-4',
  bars: 'M2.5 13.5h11 M4 11V7 M8 11V3 M12 11V5',
  tokens: 'M8 2.5 13.5 5.5 8 8.5 2.5 5.5 8 2.5Z M2.5 8.3 8 11.3l5.5-3 M2.5 11 8 14l5.5-3',
  traffic: 'M2 8h3l1.5-4 2.7 8 1.7-4H14',
  distribution: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z M8 5.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8Z M8 2.5v3.1m2 3.7 2.6 1.7',
  time: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z M8 5v3l2 1.3',
};

export default function Xa28ChartIcon({ kind }) {
  return <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[kind]}/>
  </svg>;
}
