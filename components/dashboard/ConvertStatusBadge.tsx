export function ConvertStatusBadge({ status }: { status: 'pending' | 'done' | 'failed' }) {
  const color = status === 'done' ? 'bg-green-100 text-green-700' : status === 'failed' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700';
  return <span className={`rounded px-2 py-1 text-xs ${color}`}>{status}</span>;
}
