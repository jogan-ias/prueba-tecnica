import { Injectable } from '@nestjs/common';

/** Fuente de la hora actual; se sustituye en las pruebas para fijar "ahora". */
export abstract class Reloj {
  abstract ahora(): Date;
}

@Injectable()
export class RelojSistema extends Reloj {
  ahora(): Date {
    return new Date();
  }
}
