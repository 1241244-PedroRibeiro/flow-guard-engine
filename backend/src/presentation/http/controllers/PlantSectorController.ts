import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query, ParseUUIDPipe } from '@nestjs/common';
import { PlantTopologyService } from '../../../application/topology/PlantTopologyService';
import { Roles } from '../middlewares/decorators';
import { UserRole } from '../../../domain/user/UserRole';
import { CreatePlantSectorCommand } from '../../../application/topology/dto/CreatePlantSectorCommand';
import { UpdatePlantSectorCommand } from '../../../application/topology/dto/UpdatePlantSectorCommand';
import { JoiValidationPipe } from '../pipes/JoiValidationPipe';
import { schemas } from '../validation/schemas';

@Controller('plant-sectors')
export class PlantSectorController {
  constructor(private readonly topologyService: PlantTopologyService) {}

  @Post()
  @Roles(UserRole.ENGINEER, UserRole.ADMINISTRATOR)
  async create(@Body(new JoiValidationPipe(schemas.sector)) body: CreatePlantSectorCommand) {
    return this.topologyService.createSector(body);
  }

  @Get()
  async findAll(@Query(new JoiValidationPipe(schemas.sectorsQuery)) query: { isActive?: boolean }) {
    return this.topologyService.findAllSectors(query.isActive);
  }

  @Get(':id')
  async findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.topologyService.findSectorById(id);
  }

  @Put(':id')
  @Roles(UserRole.ENGINEER, UserRole.ADMINISTRATOR)
  async update(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body(new JoiValidationPipe(schemas.sectorUpdate)) body: UpdatePlantSectorCommand) {
    return this.topologyService.updateSector(id, body);
  }

  @Delete(':id')
  @Roles(UserRole.ENGINEER, UserRole.ADMINISTRATOR)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    await this.topologyService.deleteSector(id);
  }
}
