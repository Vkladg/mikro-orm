import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Car = defineEntity({ name: 'Car', properties: { id: p.integer().primary() } });

const Trip = defineEntity({
  name: 'Trip',
  properties: {
    id: p.integer().primary(),
    note: p.string(),
    car: () => p.manyToOne(Car).deleteRule('cascade'),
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
  { name: 'removed', reset: [Trip], entity: TripWithoutCar, row: { id: 1, note: 'foo' } },
  { name: 'removed with its target', reset: [Trip, Car], entity: TripWithoutCar, row: { id: 1, note: 'foo' } },
  { name: 'replaced with a scalar', reset: [Trip], entity: TripWithCarId, row: { id: 1, note: 'foo', car_id: 1 } },
  {
    name: 'replaced with a scalar and its target removed',
    reset: [Trip, Car],
    entity: TripWithCarId,
    row: { id: 1, note: 'foo', car_id: 1 },
  },
])('foreign key is dropped and rows are kept when a relation is $name', async ({ reset, entity, row }) => {
  orm.discoverEntity(entity, reset);
  await orm.schema.update();

  expect(await orm.em.execute('select * from trip')).toEqual([row]);
  expect(await orm.em.execute('pragma foreign_key_list(trip)')).toEqual([]);
  await expect(orm.schema.getUpdateSchemaSQL()).resolves.toBe('');
});
