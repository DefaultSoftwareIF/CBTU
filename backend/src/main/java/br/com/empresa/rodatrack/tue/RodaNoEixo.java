package br.com.empresa.rodatrack.tue;

import br.com.empresa.rodatrack.roda.Medidas;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Representa a associação de uma roda física (por ID) e suas medidas atuais em um eixo do trem.
 */
public record RodaNoEixo(
        @NotBlank String rodaId,
        @NotNull @Valid Medidas medidas
) {
}
