import Joi from 'joi';
import { UserRole } from '../../../domain/user/UserRole';
import { UserStatus } from '../../../domain/user/UserStatus';
import { SensorType } from '../../../domain/sensor/SensorType';
import { LineStatus } from '../../../domain/topology/LineStatus';

const text = (max: number, min = 1) => Joi.string().trim().min(min).max(max);
const id = Joi.string().uuid({ version: 'uuidv4' });
const role = Joi.string().valid(...Object.values(UserRole));
const email = Joi.string().trim().email({ tlds: { allow: false } }).max(255).required();
const identity = {
  firstName: text(75).required(), lastName: text(75).required(),
  email, password: Joi.string().min(1).max(1024).required(),
};
export const schemas = {
  login: Joi.object({ email, password: Joi.string().min(1).max(1024).required() }).required(),
  register: Joi.object(identity).required(),
  user: Joi.object({ ...identity, roles: Joi.array().items(role).min(1).unique().required() }).required(),
  roles: Joi.object({ roles: Joi.array().items(role).min(1).unique().required() }).required(),
  status: Joi.object({ status: Joi.string().valid(UserStatus.ACTIVE, UserStatus.DEACTIVATED).required() }).required(),
  usersQuery: Joi.object({ role, status: Joi.string().valid(...Object.values(UserStatus)),
    page: Joi.number().integer().min(1).default(1), pageSize: Joi.number().integer().min(1).max(100).default(20) }).required(),
  sector: Joi.object({ sectorCode: text(30, 3).required(), name: text(120, 2).required(), description: text(2000).optional() }).required(),
  sectorUpdate: Joi.object({ name: text(120, 2).required(), description: text(2000).optional() }).required(),
  sectorsQuery: Joi.object({ isActive: Joi.boolean() }).required(),
  line: Joi.object({ sectorId: id.required(), lineCode: text(30, 3).required(), name: text(150, 2).required() }).required(),
  lineUpdate: Joi.object({ operationalStatus: Joi.string().valid(...Object.values(LineStatus)).required(),
    expectedVersion: Joi.number().integer().min(1).required(), reason: text(500) }).required(),
  linesQuery: Joi.object({ sectorId: id, operationalStatus: Joi.string().valid(...Object.values(LineStatus)) }).required(),
  sensor: Joi.object({ lineId: id.required(), serialNumber: text(40, 3).required(),
    sensorType: Joi.string().valid(...Object.values(SensorType)).required() }).required(),
  sensorQuery: Joi.object({ lineId: id, sensorType: Joi.string().valid(...Object.values(SensorType)), isActive: Joi.boolean() }).required(),
  threshold: Joi.object({ warningLimit: Joi.number().required(), criticalLimit: Joi.number().required(),
    unit: text(20).required(), windowSizeSamples: Joi.number().integer().min(3).max(128).optional() }).required(),
};
