import { Pipe, PipeTransform } from '@angular/core';
import { Role } from '../core/models';

@Pipe({ name: 'roleLabel' })
export class RoleLabelPipe implements PipeTransform {
  transform(role: Role | string | null | undefined): string {
    switch (role) {
      case 'student':
        return 'Estudiante';
      case 'teacher':
        return 'Docente';
      case 'admin':
        return 'Administrador';
      default:
        return 'Usuario';
    }
  }
}
