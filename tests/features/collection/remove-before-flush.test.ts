import { type Collection, defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Tag = defineEntity({
  name: 'Tag',
  properties: {
    id: p.integer().primary(),
    books: () => p.manyToMany(Book).mappedBy('tags'),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    tags: () => p.manyToMany(Tag).inversedBy('books'),
  },
});

let orm: MikroORM;

beforeEach(async () => {
  orm = await MikroORM.init({ entities: [Tag, Book], dbName: ':memory:' });
  await orm.schema.create();
  orm.em.create(Book, { id: 1, tags: [{ id: 1 }, { id: 2 }] });
  orm.em.create(Tag, { id: 3 });
  await orm.em.flush();
  orm.em.clear();
});

afterEach(() => orm.close(true));

const getTags = async (id: number) => {
  const book = await orm.em.fork().findOneOrFail(Book, id, { populate: ['tags'], orderBy: { tags: { id: 1 } } });
  return book.tags.getIdentifiers();
};

test.each([
  { name: 'remove()', change: (tags: Collection<any>) => tags.remove(tags[1]), expected: [1, 3] },
  { name: 'set()', change: (tags: Collection<any>) => tags.set([tags[0], tags[2]]), expected: [1, 3] },
  {
    name: 'em.assign()',
    change: (tags: Collection<any>) => orm.em.assign(tags.owner as any, { tags: [1, 3] }),
    expected: [1, 3],
  },
  { name: 'removeAll()', change: (tags: Collection<any>) => tags.removeAll(), expected: [] },
])('$name on a new entity is respected when the inverse side is not loaded', async ({ change, expected }) => {
  const tags = await orm.em.findAll(Tag, { orderBy: { id: 1 } });
  const book = orm.em.create(Book, { id: 2, tags });
  change(book.tags);
  await orm.em.flush();

  expect(await getTags(2)).toEqual(expected);
  expect(await getTags(1)).toEqual([1, 2]);
});

test('removing an added item from the inverse side is respected when the owning side is not loaded', async () => {
  const book = await orm.em.findOneOrFail(Book, 1);
  const tag = await orm.em.findOneOrFail(Tag, 3, { populate: ['books'] });
  tag.books.add(book);
  tag.books.remove(book);
  await orm.em.flush();

  expect(await getTags(1)).toEqual([1, 2]);
});
