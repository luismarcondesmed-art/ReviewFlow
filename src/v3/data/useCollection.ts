import { useEffect, useState } from 'react';
import type { CollectionName, EntityTypes } from '../../domain/entities';
import type { Filter } from '../../data/repository';
import { useRepository } from './RepositoryProvider';

/** Live rows of a collection; `undefined` until the first snapshot arrives. */
export function useCollection<K extends CollectionName>(collection: K, filter?: Filter<K>) {
  const { repo } = useRepository();
  const [rows, setRows] = useState<EntityTypes[K][] | undefined>(undefined);
  const field = filter?.field;
  const equals = filter?.equals;
  useEffect(() => {
    setRows(undefined);
    const where = field === undefined || equals === undefined ? undefined : { field, equals } as Filter<K>;
    return repo.watch(collection, setRows, where);
  }, [repo, collection, field, equals]);
  return rows;
}
