import { inject, Service } from '@angular/core';
import { environment } from '../../../environments/environment';
import { MeasureRequest, MeasureResponse } from '../../shared/interfaces/measure.interface';
import { Observable } from 'rxjs';
import { HttpClient } from '@angular/common/http';

@Service()
export class MeasureService {

  private http = inject(HttpClient);
  private readonly measureUrl = environment.measureUrl;

  create(measureRequest: MeasureRequest): Observable<MeasureResponse> {
    return this.http.post<MeasureResponse>(this.measureUrl, measureRequest);
  }

  update(id: number, measureRequest: MeasureRequest): Observable<MeasureResponse> {
    return this.http.put<MeasureResponse>(`${this.measureUrl}/${id}`, measureRequest);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.measureUrl}/${id}`);
  }

  getByDateRange(from: string, to: string): Observable<MeasureResponse[]> {
    return this.http.get<MeasureResponse[]>(this.measureUrl, {
      params: {
        from: from,
        to: to,
      }
    });
  }

}
