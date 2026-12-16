import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { PlantTopologyService } from '../../../application/topology/PlantTopologyService';
import { Roles } from '../middlewares/decorators';
import { UserRole } from '../../../domain/user/UserRole';
import { CreateConveyorLineCommand } from '../../../application/topology/dto/CreateConveyorLineCommand';
import { UpdateLineOperationalStatusCommand } from '../../../application/topology/dto/UpdateLineOperationalStatusCommand';
import { JoiValidationPipe } from '../pipes/JoiValidationPipe';
import { schemas } from '../validation/schemas';

@Controller('conveyor-lines')
export class ConveyorLineController {
  constructor(private readonly topologyService: PlantTopologyService) {}

  @Post()
  @Roles(UserRole.ENGINEER, UserRole.ADMINISTRATOR)
  async create(@Body(new JoiValidationPipe(schemas.line)) body: CreateConveyorLineCommand) {
    return this.topologyService.createConveyorLine(body);
  }

  @Get()
  async findAll(@Query(new JoiValidationPipe(schemas.linesQuery)) query: { sectorId?: string; operationalStatus?: string }) {
    return this.topologyService.findLineHealthSummaries(query);
  }

  @Get(':id')
  async findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.topologyService.findLineSummaryById(id);
  }

  @Patch(':id/operational-status')
  async updateStatus(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new JoiValidationPipe(schemas.lineUpdate)) body: UpdateLineOperationalStatusCommand,
  ) {
    return this.topologyService.updateLineStatus(id, body);
  }

  @Delete(':id')
  @Roles(UserRole.ENGINEER, UserRole.ADMINISTRATOR)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    await this.topologyService.deleteLine(id);
  }
}
