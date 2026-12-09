import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../ui/button';
export function Pagination({ pagination: p, onPage }) {
  return (
    <div className="pagination">
      <span>
        {p.total
          ? `${(p.page - 1) * p.pageSize + 1}–${Math.min(p.page * p.pageSize, p.total)} of ${p.total}`
          : '0 results'}
      </span>
      <div>
        <Button
          size="icon"
          variant="outline"
          disabled={!p.hasPrevious}
          onClick={() => onPage(p.page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </Button>
        <span>
          Page {p.page} of {Math.max(1, p.totalPages)}
        </span>
        <Button
          size="icon"
          variant="outline"
          disabled={!p.hasNext}
          onClick={() => onPage(p.page + 1)}
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </Button>
      </div>
    </div>
  );
}
