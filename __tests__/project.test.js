const request = require('supertest');
const app = require('../app');
const { User, Project, sequelize } = require('../models');
const { signToken } = require('../helpers/jwt');

let access_token;
let testUser;
let testProject;

beforeAll(async () => {
  await sequelize.sync({ force: true });
  testUser = await User.create({ email: 'owner@example.com', password: 'password123' });
  access_token = signToken({ id: testUser.id, email: testUser.email });
});

afterAll(async () => {
  await sequelize.close();
});

describe('Project Routes', () => {
  it('POST /projects - should create a project if logged in', async () => {
    const res = await request(app)
      .post('/projects')
      .set('access_token', access_token)
      .send({ name: 'Aero Alpha', description: 'Testing project' });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.name).toBe('Aero Alpha');
    
    testProject = res.body;
  });

  it('GET /projects - should fetch all projects', async () => {
    const res = await request(app)
      .get('/projects')
      .set('access_token', access_token);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('POST /projects - should fail if not logged in', async () => {
    const res = await request(app)
      .post('/projects')
      .send({ name: 'Hacktiv8 Project' });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Please login first');
  });
});
