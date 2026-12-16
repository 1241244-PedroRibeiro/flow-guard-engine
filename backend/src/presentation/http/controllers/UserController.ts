import { Body, Controller, Get, Param, Patch, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { UserService } from '../../../application/user/UserService';
import { Roles } from '../middlewares/decorators';
import { UserRole } from '../../../domain/user/UserRole';
import { CreateUserCommand } from '../../../application/user/dto/CreateUserCommand';
import { UpdateUserStatusCommand } from '../../../application/user/dto/UpdateUserStatusCommand';
import { UpdateUserRolesCommand } from '../../../application/user/dto/UpdateUserRolesCommand';
import { JoiValidationPipe } from '../pipes/JoiValidationPipe';
import { schemas } from '../validation/schemas';

@Controller('users')
@Roles(UserRole.ADMINISTRATOR)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  async create(@Body(new JoiValidationPipe(schemas.user)) body: CreateUserCommand) {
    return this.userService.createUser(body);
  }

  @Get()
  async list(@Query(new JoiValidationPipe(schemas.usersQuery)) query: { role?: string; status?: string; page: number; pageSize: number }) {
    return this.userService.listUsers({ role: query.role, status: query.status }, query);
  }

  @Patch(':id/status')
  async updateStatus(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body(new JoiValidationPipe(schemas.status)) body: UpdateUserStatusCommand) {
    return this.userService.updateStatus(id, body);
  }

  @Patch(':id/roles')
  async updateRoles(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body(new JoiValidationPipe(schemas.roles)) body: UpdateUserRolesCommand) {
    return this.userService.updateRoles(id, body);
  }
}
