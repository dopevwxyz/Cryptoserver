const request = require('supertest');
const app = require('../app');
const { User, sequelize } = require('../models');

beforeAll(async () => {
  // Gunakan sinkronisasi force true HANYA saat environment test
  // Ingat untuk set environment variable NODE_ENV=test
  await sequelize.sync({ force: true });
});

afterAll(async () => {
  await sequelize.close();
});

describe('Authentication Routes', () => {
  it('POST /register - should successfully register a new user', async () => {
    const res = await request(app).post('/register').send({
      email: 'test@example.com',
      password: 'password123'
    });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.email).toBe('test@example.com');
  });

  it('POST /login - should successfully login and return access token', async () => {
    const res = await request(app).post('/login').send({
      email: 'test@example.com',
      password: 'password123'
    });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('access_token');
  });

  it('POST /login - should fail with invalid credentials', async () => {
    const res = await request(app).post('/login').send({
      email: 'test@example.com',
      password: 'wrongpassword'
    });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });
});
