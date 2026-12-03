package br.com.empresa.rodatrack.usinagem;

import br.com.empresa.rodatrack.roda.Medidas;
import br.com.empresa.rodatrack.tue.SensorTipo;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Representa um lote/evento de usinagem completo para um TUE,
 * preservando a hierarquia de carros, truques, eixos e rodas com seus valores de antes e depois.
 */
@Document("usinagens_tue")
public record UsinagemTue(
        @Id String id,
        String tueId,
        String usuarioId,
        Instant criadoEm,
        String regraVersao,
        List<CarroUsinagem> carros,
        List<AcaoComacItem> checklistAcoesComac,
        String resumo
) {
    public record CarroUsinagem(
            String carroId,
            List<TruqueUsinagem> truques
    ) {}

    public record TruqueUsinagem(
            String bogieId,
            List<EixoUsinagem> eixos
    ) {}

    public record EixoUsinagem(
            String axleId,
            SensorTipo sensor,
            RodaUsinagem rodaEsquerda,
            RodaUsinagem rodaDireita,
            boolean condenado,
            String motivoCondenacao
    ) {}

    public record RodaUsinagem(
            String rodaId,
            Medidas medidasAntes,
            Medidas medidasApos,
            BigDecimal remocaoMm,
            String perfilNome,
            boolean condenado,
            String motivoCondenacao
    ) {}

    public record AcaoComacItem(
            String eixoId,
            String sistema,
            String acaoNecessaria
    ) {}
}
