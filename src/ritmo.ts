/**
 * Vigila los fps y ajusta la resolución para no bajar de 60. Baja deprisa y
 * sube con cautela: si una subida provoca tirones, no lo reintenta en un minuto.
 */
export class Ritmo {
  escala = 1;
  media = 16.7;
  peor = 0;
  private peorAhora = 0;
  private t = 0;
  private bien = 0;
  private veto = 0;
  private subio = false;

  medir(ms: number): boolean {
    if (ms > 250) return false; // vuelta de segundo plano o carga: no cuenta
    this.media += (ms - this.media) * 0.05;
    this.peorAhora = Math.max(this.peorAhora, ms);
    this.t += ms;
    this.veto = Math.max(0, this.veto - ms);
    if (this.t < 1200) return false;
    this.t = 0;
    this.peor = this.peorAhora;
    this.peorAhora = 0;
    if (this.media > 18.6 && this.escala > 0.5) {
      this.escala = Math.max(0.5, this.escala * (this.media > 26 ? 0.8 : 0.9));
      if (this.subio) this.veto = 60000;
      this.subio = false;
      this.bien = 0;
      this.media = 16.7;
      return true;
    }
    if (this.media < 17.3) this.bien++;
    else this.bien = 0;
    if (this.bien >= 6 && this.escala < 1 && this.veto === 0) {
      this.escala = Math.min(1, this.escala * 1.1);
      this.subio = true;
      this.bien = 0;
      return true;
    }
    return false;
  }
}
