package br.com.empresa.rodatrack.tue;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Representa um eixo (rodeiro) contendo roda esquerda, roda direita e seu sensor associado (ATC/Hasler).
 */
public record Eixo(
        @NotBlank String axleId,
        @NotNull @Valid RodaNoEixo rodaEsquerda,
        @NotNull @Valid RodaNoEixo rodaDireita,
        @NotNull SensorTipo sensor
) {
}
