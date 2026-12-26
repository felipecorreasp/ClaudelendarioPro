import { ExternalLink } from 'lucide-react';

export function CourseReviewsLink({ code }: { code: string }) {
  const sigla = code.trim().toUpperCase().split(/\s+/)[0];
  if (!sigla) return null;
  return (
    <a className="course-reviews-link" href={'https://buscaramos.osuc.dev/' + encodeURIComponent(sigla)}
      target="_blank" rel="noopener noreferrer" aria-label={'Reseñas de ' + sigla + ' (nueva pestaña)'}>
      Reseñas <ExternalLink size={12} aria-hidden="true" />
    </a>
  );
}
