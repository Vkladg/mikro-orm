import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Car = defineEntity({ name: 'Car', properties: { id: p.integer().primary() } });

const Trip = defineEntity({
  name: 'Trip',
  properties: {
    id: p.integer().primary(),
    note: p.string(),
    car: () => p.manyToOne(Car),
  },
});

const TripWithoutCar = defineEntity({
  name: 'Trip',
  properties: {
    id: p.integer().primary(),
    note: p.string(),
  },
});

const TripWithCarId = defineEntity({
  name: 'Trip',
  properties: {
    id: p.integer().primary(),
    note: p.string(),
    carId: p.integer().fieldName('car_id'),
  },
});

let orm: MikroORM;

beforeEach(async () => {
  orm = await MikroORM.init({ entities: [Car, Trip], dbName: ':memory:' });
  await orm.schema.create();
  await orm.em.insert(Car, { id: 1 });
  await orm.em.insert(Trip, { id: 1, note: 'foo', car: 1 });
});

afterEach(() => orm.close(true));

test.each([
  { name: 'removed', entity: TripWithoutCar, row: { id: 1, note: 'foo' } },
  { name: 'replaced with a scalar property', entity: TripWithCarId, row: { id: 1, note: 'foo', car_id: 1 } },
])('foreign key is dropped when a relation is $name', async ({ entity, row }) => {
  orm.discoverEntity(entity, Trip);
  await orm.schema.update();

  expect(await orm.em.execute('select * from trip')).toEqual([row]);
  expect(await orm.em.execute('pragma foreign_key_list(trip)')).toEqual([]);
  await expect(orm.schema.getUpdateSchemaSQL()).resolves.toBe('');
});
