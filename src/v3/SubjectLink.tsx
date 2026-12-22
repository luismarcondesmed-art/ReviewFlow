import { Link } from 'react-router';
import { SubjectChip } from './ui/components';

export const subjectPath = (id: string) => `/materia/${encodeURIComponent(id)}`;

/** The subject chip as a link to its page. Inside buttons and links use the plain SubjectChip. */
export function SubjectLink({ id, name, colour }: { id: string; name: string; colour?: string }) {
  return <Link to={subjectPath(id)} className="rf-chip-link" viewTransition aria-label={`Matéria: ${name}`}><SubjectChip id={id} name={name} colour={colour} /></Link>;
}
