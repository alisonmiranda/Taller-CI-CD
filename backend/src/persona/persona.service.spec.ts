import { Test, TestingModule } from '@nestjs/testing';
import { PersonaService } from './persona.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Persona } from './entities/persona.entity';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { NotFoundException } from '@nestjs/common';
import { CreatePersonaDto } from './dto/create-persona.dto';
import { UpdatePersonaDto } from './dto/update-persona.dto';

describe('PersonaService', () => {
  let service: PersonaService;

  // Repositorio TypeORM simulado: no hay conexión a PostgreSQL.
  let repo: {
    create: jest.Mock<(dto: CreatePersonaDto) => Persona>;
    save: jest.Mock<(persona: Persona) => Promise<Persona>>;
    find: jest.Mock<() => Promise<Persona[]>>;
    findOneBy: jest.Mock<(where: { id_persona: string }) => Promise<Persona | null>>;
    remove: jest.Mock<(persona: Persona) => Promise<Persona>>;
  };

  const ID_EXISTENTE = '550e8400-e29b-41d4-a716-446655440000';
  const ID_INEXISTENTE = '00000000-0000-0000-0000-000000000000';

  // Se devuelve un objeto nuevo en cada llamada para evitar contaminación entre casos.
  const ejemplo = (): Persona => ({
    id_persona: ID_EXISTENTE,
    nombres: 'Yaisa',
    apellidos: 'Padilla',
    identificacion: '1726385162',
    correo: 'yai@gmail.com',
    telefono: '0987654321',
    estado: true,
  });

  const dtoDe = (persona: Persona): CreatePersonaDto => ({
    nombres: persona.nombres,
    apellidos: persona.apellidos,
    identificacion: persona.identificacion,
    correo: persona.correo,
    telefono: persona.telefono ?? undefined,
  });

  beforeEach(async () => {
    repo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneBy: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PersonaService,
        {
          provide: getRepositoryToken(Persona),
          useValue: repo,
        },
      ],
    }).compile();

    service = module.get<PersonaService>(PersonaService);
  });

  // ---------------------------------------------------------------- create
  it('C01: crea y guarda una persona', async () => {
    // ARRANGE
    const persona = ejemplo();
    const dto = dtoDe(persona);
    repo.create.mockReturnValue(persona);
    repo.save.mockResolvedValue(persona);

    // ACT
    const resultado = await service.create(dto);

    // ASSERT
    expect(repo.create).toHaveBeenCalledWith(dto);
    expect(repo.save).toHaveBeenCalledWith(persona);
    expect(resultado).toEqual({ ...persona, id: -999 });
  });

  it('C02: propaga el error cuando save falla al crear', async () => {
    // ARRANGE
    const persona = ejemplo();
    const dto = dtoDe(persona);
    repo.create.mockReturnValue(persona);
    repo.save.mockRejectedValue(new Error('Error al guardar la persona'));

    // ACT + ASSERT
    await expect(service.create(dto)).rejects.toThrow('Error al guardar la persona');
    expect(repo.create).toHaveBeenCalledWith(dto);
    expect(repo.save).toHaveBeenCalledWith(persona);
  });

  // --------------------------------------------------------------- findAll
  it('C03: lista todas las personas', async () => {
    // ARRANGE
    const lista = [ejemplo(), { ...ejemplo(), id_persona: 'otro-id', identificacion: '0999999999' }];
    repo.find.mockResolvedValue(lista);

    // ACT
    const resultado = await service.findAll();

    // ASSERT
    expect(repo.find).toHaveBeenCalledTimes(1);
    expect(resultado).toEqual(lista);
    expect(resultado).toHaveLength(2);
  });

  it('C04: propaga el error cuando find falla al listar', async () => {
    // ARRANGE
    repo.find.mockRejectedValue(new Error('Error al consultar personas'));

    // ACT + ASSERT
    await expect(service.findAll()).rejects.toThrow('Error al consultar personas');
    expect(repo.find).toHaveBeenCalledTimes(1);
  });

  // --------------------------------------------------------------- findOne
  it('C05: devuelve la persona cuando el ID existe', async () => {
    // ARRANGE
    const persona = ejemplo();
    repo.findOneBy.mockResolvedValue(persona);

    // ACT
    const resultado = await service.findOne(ID_EXISTENTE);

    // ASSERT
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: ID_EXISTENTE });
    expect(resultado).toEqual(persona);
  });

  it('C06: rechaza un ID que no existe', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(null);

    // ACT + ASSERT
    await expect(service.findOne(ID_INEXISTENTE)).rejects.toThrow(NotFoundException);
    await expect(service.findOne(ID_INEXISTENTE)).rejects.toThrow(
      `Persona ${ID_INEXISTENTE} no encontrada`,
    );
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: ID_INEXISTENTE });
  });

  // ---------------------------------------------------------------- update
  it('C07: actualiza y guarda una persona existente', async () => {
    // ARRANGE
    const dto: UpdatePersonaDto = { nombres: 'Yaisa Maria', telefono: '0911111111' };
    const actualizada = { ...ejemplo(), ...dto };
    repo.findOneBy.mockResolvedValue(ejemplo());
    repo.save.mockResolvedValue(actualizada);

    // ACT
    const resultado = await service.update(ID_EXISTENTE, dto);

    // ASSERT
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: ID_EXISTENTE });
    expect(repo.save).toHaveBeenCalledWith(actualizada);
    expect(resultado).toEqual(actualizada);
  });

  it('C08: no actualiza si la persona no existe', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(null);

    // ACT + ASSERT
    await expect(service.update(ID_INEXISTENTE, { nombres: 'Nuevo' })).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  // ---------------------------------------------------------------- remove
  it('C09: elimina una persona existente', async () => {
    // ARRANGE
    const persona = ejemplo();
    repo.findOneBy.mockResolvedValue(persona);
    repo.remove.mockResolvedValue(persona);

    // ACT
    const resultado = await service.remove(ID_EXISTENTE);

    // ASSERT
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: ID_EXISTENTE });
    expect(repo.remove).toHaveBeenCalledWith(persona);
    expect(resultado).toBeUndefined();
  });

  it('C10: no elimina si la persona no existe', async () => {
    // ARRANGE
    repo.findOneBy.mockResolvedValue(null);

    // ACT + ASSERT
    await expect(service.remove(ID_INEXISTENTE)).rejects.toThrow(NotFoundException);
    expect(repo.remove).not.toHaveBeenCalled();
  });
});
