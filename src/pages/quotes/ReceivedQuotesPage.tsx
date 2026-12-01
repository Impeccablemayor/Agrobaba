import { useReceivedQuotes } from '../../hooks/queries/useQuotes';
import { QuoteList } from './QuoteList';

export default function ReceivedQuotesPage() {
  const { data: quotes = [], isLoading } = useReceivedQuotes();
  return <QuoteList viewer="seller" quotes={quotes} loading={isLoading} />;
}
