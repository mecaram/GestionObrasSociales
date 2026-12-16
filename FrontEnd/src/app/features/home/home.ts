import { Component, OnInit, inject, signal } from '@angular/core';
import { HealthService, HealthStatus } from '../../core/services/health';

@Component({
  selector: 'app-home',
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home implements OnInit {
  private readonly healthService = inject(HealthService);

  protected readonly cargando = signal(true);
  protected readonly estado = signal<HealthStatus | null>(null);

  ngOnInit(): void {
    this.consultar();
  }

  protected consultar(): void {
    this.cargando.set(true);
    this.healthService.check().subscribe((estado) => {
      this.estado.set(estado);
      this.cargando.set(false);
    });
  }
}
