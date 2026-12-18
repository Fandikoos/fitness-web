import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ExerciseTemplateResponse } from '../../shared/interfaces/exercise-template.interface';
import { PageResponse } from '../../shared/interfaces/page-response';
import { environment } from '../../../environments/environment';

@Service()
export class ExerciseService {

  private http = inject(HttpClient);
  private url = environment.exerciseTemplatesUrl;

  getAll(): Observable<ExerciseTemplateResponse[]> {
    return this.http.get<ExerciseTemplateResponse[]>(this.url);
  }

  getByNameAndMuscleGroup(page: number, size: number, name: string, muscleGroup: string): Observable<PageResponse<ExerciseTemplateResponse>> {
    const url = `${this.url}/search`;
    return this.http.get<PageResponse<ExerciseTemplateResponse>>(url, {
      params: {
        page: page,
        size: size,
        name: name,
        muscleGroup: muscleGroup,
      }
    });
  }

}
