import { useMyQuotes } from '../../hooks/queries/useQuotes';
import { QuoteList } from './QuoteList';

export default function MyQuotesPage() {
  const { data: quotes = [], isLoading } = useMyQuotes();
  return <QuoteList viewer="buyer" quotes={quotes} loading={isLoading} />;
}
