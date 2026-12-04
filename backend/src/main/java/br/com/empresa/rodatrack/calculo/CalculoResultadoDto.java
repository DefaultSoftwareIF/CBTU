package br.com.empresa.rodatrack.calculo;

import br.com.empresa.rodatrack.tue.Tue;
import java.util.List;

public record CalculoResultadoDto(
        Tue dadosEntrada,
        List<CarroResultado> carros,
        List<AcaoComacItem> checklistAcoesComac,
        String resumo
) {
    public record CarroResultado(
            String carroId,
            List<EixoResultado> eixos
    ) {}

    public record EixoResultado(
            String eixoId,
            List<RodaResultado> rodas,
            boolean condenado,
            String motivoCondenacao
    ) {}

    public record RodaResultado(
            String rodaId,      // ID / série global da roda (ex: RD-0417)
            int indiceRoda,     // 0 = Esquerda, 1 = Direita
            double diametroInicial,
            double diametroFinal,
            String perfilSelecionado,
            boolean condenado,
            String motivoCondenacao
    ) {}

    public record AcaoComacItem(
            String eixoId,
            String sistema,
            String acaoNecessaria
    ) {}
}
