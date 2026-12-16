import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService } from '../../../application/auth/AuthService';
import { LoginCommand } from '../../../application/auth/dto/LoginCommand';
import { RegisterCommand } from '../../../application/auth/dto/RegisterCommand';
import { Public } from '../middlewares/decorators';
import { JoiValidationPipe } from '../pipes/JoiValidationPipe';
import { schemas } from '../validation/schemas';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body(new JoiValidationPipe(schemas.login)) body: LoginCommand) {
    return this.authService.login(body);
  }

  @Public()
  @Post('register')
  async register(@Body(new JoiValidationPipe(schemas.register)) body: RegisterCommand) {
    return this.authService.register(body);
  }
}
