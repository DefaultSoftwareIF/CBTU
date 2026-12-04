package br.com.empresa.rodatrack.calculo;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

import br.com.empresa.rodatrack.roda.Medidas;
import br.com.empresa.rodatrack.tue.Carro;
import br.com.empresa.rodatrack.tue.Eixo;
import br.com.empresa.rodatrack.tue.RodaNoEixo;
import br.com.empresa.rodatrack.tue.Truque;
import br.com.empresa.rodatrack.tue.Tue;
import br.com.empresa.rodatrack.tue.TueRepository;
import br.com.empresa.rodatrack.usinagem.UsinagemTue;
import br.com.empresa.rodatrack.usinagem.UsinagemTueRepository;

@Service
public class CalculoRodaService {

    private final TueRepository tueRepository;
    private final UsinagemTueRepository usinagemTueRepository;

    public CalculoRodaService(TueRepository tueRepository, UsinagemTueRepository usinagemTueRepository) {
        this.tueRepository = tueRepository;
        this.usinagemTueRepository = usinagemTueRepository;
    }

    public CalculoResultadoDto calcular(Tue tue, List<Double> profundidadeDefeitosRaio) {
        double raioDefeitoPadrao = 1.0;
        double passeMinimoRaioLimpeza = 1.5;

        List<CalculoResultadoDto.CarroResultado> carrosProcessados = new ArrayList<>();
        List<CalculoResultadoDto.AcaoComacItem> checklistAcoesComac = new ArrayList<>();

        for (Carro carro : tue.carros()) {
            List<CalculoResultadoDto.EixoResultado> eixosProcessados = new ArrayList<>();

            for (Truque truque : carro.truques()) {
                for (Eixo eixo : truque.eixos()) {
                    RodaNoEixo rodaEsq = eixo.rodaEsquerda();
                    RodaNoEixo rodaDir = eixo.rodaDireita();

                    Medidas medidaEsq = rodaEsq.medidas();
                    Medidas medidaDir = rodaDir.medidas();

                    double d1 = medidaEsq.diametro().doubleValue();
                    double d2 = medidaDir.diametro().doubleValue();
                    double sd1 = medidaEsq.frisoEspessura().doubleValue();
                    double sd2 = medidaDir.frisoEspessura().doubleValue();

                    // 1. Seleção de perfil econômico
                    String prof1 = obterNomePerfil(sd1);
                    String prof2 = obterNomePerfil(sd2);

                    // 2. Cálculo do diâmetro limpo individual
                    double remocao1 = Math.max(raioDefeitoPadrao, passeMinimoRaioLimpeza) * 2;
                    double remocao2 = Math.max(raioDefeitoPadrao, passeMinimoRaioLimpeza) * 2;

                    double alvo1 = d1 - remocao1;
                    double alvo2 = d2 - remocao2;

                    // 3. Regra do eixo (diferença <= 0.3mm)
                    double diametroFinalEixo = Math.min(alvo1, alvo2);

                    boolean eixoCondenado = false;
                    String motivoEixo = "";

                    if (diametroFinalEixo < 825.0) {
                        eixoCondenado = true;
                        motivoEixo = String.format("Diâmetro final (%.2f mm) abaixo do limite de sucateamento (825 mm).", diametroFinalEixo);
                    } else if (sd1 < 27.5 || sd2 < 27.5) {
                        eixoCondenado = true;
                        motivoEixo = "Espessura do flange abaixo do limite operacional de 27.5 mm.";
                    }

                    // Dados individuais por roda
                    boolean roda1Condenada = d1 < 825.0 || sd1 < 27.5;
                    boolean roda2Condenada = d2 < 825.0 || sd2 < 27.5;

                    CalculoResultadoDto.RodaResultado rodaRes1 = new CalculoResultadoDto.RodaResultado(
                            rodaEsq.rodaId(), 0, d1, diametroFinalEixo, prof1, roda1Condenada, roda1Condenada ? "Condenada por limite" : ""
                    );
                    CalculoResultadoDto.RodaResultado rodaRes2 = new CalculoResultadoDto.RodaResultado(
                            rodaDir.rodaId(), 1, d2, diametroFinalEixo, prof2, roda2Condenada, roda2Condenada ? "Condenada por limite" : ""
                    );

                    eixosProcessados.add(new CalculoResultadoDto.EixoResultado(
                            eixo.axleId(),
                            List.of(rodaRes1, rodaRes2),
                            eixoCondenado,
                            motivoEixo
                    ));

                    // Checklist COMAC
                    String eixoId = eixo.axleId();
                    if (List.of("11", "22", "82", "71").contains(eixoId)) {
                        checklistAcoesComac.add(new CalculoResultadoDto.AcaoComacItem(
                                eixoId, "ATC",
                                String.format("Rodeiro %s usinado. Obrigatório atualizar o diâmetro via notebook no sistema ATC (ATP1/ATP2) e verificar altura da antena (67±5 mm).", eixoId)
                        ));
                    } else if (List.of("12", "21", "81", "72").contains(eixoId)) {
                        checklistAcoesComac.add(new CalculoResultadoDto.AcaoComacItem(
                                eixoId, "HASLER",
                                String.format("Rodeiro %s usinado. Obrigatório atualizar o diâmetro no velocímetro / registrador HASLER.", eixoId)
                        ));
                    } else {
                        checklistAcoesComac.add(new CalculoResultadoDto.AcaoComacItem(
                                eixoId, "NENHUM",
                                String.format("Rodeiro %s sem sensor embarcado dedicado.", eixoId)
                        ));
                    }
                }
            }

            carrosProcessados.add(new CalculoResultadoDto.CarroResultado(carro.carId(), eixosProcessados));
        }

        String resumo = String.format("Cálculo de reperfilado processado com sucesso para o TUE %s com rastreabilidade por ID de roda (Esq/Dir).", tue.tueId());

        return new CalculoResultadoDto(tue, carrosProcessados, checklistAcoesComac, resumo);
    }

    /**
     * Executa o cálculo e efetiva a gravação do lote de usinagem hierárquico (UsinagemTue) no MongoDB.
     */
    public CalculoResultadoDto efetivarUsinagem(Tue tue, List<Double> profundidadeDefeitosRaio, String usuarioId) {
        CalculoResultadoDto resultado = calcular(tue, profundidadeDefeitosRaio);

        // 1. Salva o TUE estruturado
        tueRepository.save(tue);

        // 2. Constrói o documento hierárquico de usinagem do TUE (UsinagemTue)
        Instant agora = Instant.now();
        List<UsinagemTue.CarroUsinagem> carrosUsinagem = new ArrayList<>();

        for (Carro carro : tue.carros()) {
            var carroRes = resultado.carros().stream()
                    .filter(c -> c.carroId().equals(carro.carId()))
                    .findFirst()
                    .orElse(null);

            List<UsinagemTue.TruqueUsinagem> truquesUsinagem = new ArrayList<>();

            for (Truque truque : carro.truques()) {
                List<UsinagemTue.EixoUsinagem> eixosUsinagem = new ArrayList<>();

                for (Eixo eixo : truque.eixos()) {
                    var eixoRes = (carroRes != null) ? carroRes.eixos().stream()
                            .filter(e -> e.eixoId().equals(eixo.axleId()))
                            .findFirst()
                            .orElse(null) : null;

                    var rodaEsqRes = (eixoRes != null) ? eixoRes.rodas().stream().filter(r -> r.indiceRoda() == 0).findFirst().orElse(null) : null;
                    var rodaDirRes = (eixoRes != null) ? eixoRes.rodas().stream().filter(r -> r.indiceRoda() == 1).findFirst().orElse(null) : null;

                    Medidas antesEsq = eixo.rodaEsquerda().medidas();
                    Medidas aposEsq = rodaEsqRes != null ? new Medidas(
                            BigDecimal.valueOf(rodaEsqRes.diametroFinal()),
                            antesEsq.aro(), antesEsq.frisoEspessura(), antesEsq.frisoAltura(), antesEsq.anguloEixo()
                    ) : antesEsq;

                    BigDecimal remocaoEsq = rodaEsqRes != null ? BigDecimal.valueOf(rodaEsqRes.diametroInicial() - rodaEsqRes.diametroFinal()) : BigDecimal.ZERO;

                    UsinagemTue.RodaUsinagem rodaUsinagemEsq = new UsinagemTue.RodaUsinagem(
                            eixo.rodaEsquerda().rodaId(),
                            antesEsq,
                            aposEsq,
                            remocaoEsq,
                            rodaEsqRes != null ? rodaEsqRes.perfilSelecionado() : "Padrão",
                            rodaEsqRes != null && rodaEsqRes.condenado(),
                            rodaEsqRes != null ? rodaEsqRes.motivoCondenacao() : ""
                    );

                    Medidas antesDir = eixo.rodaDireita().medidas();
                    Medidas aposDir = rodaDirRes != null ? new Medidas(
                            BigDecimal.valueOf(rodaDirRes.diametroFinal()),
                            antesDir.aro(), antesDir.frisoEspessura(), antesDir.frisoAltura(), antesDir.anguloEixo()
                    ) : antesDir;

                    BigDecimal remocaoDir = rodaDirRes != null ? BigDecimal.valueOf(rodaDirRes.diametroInicial() - rodaDirRes.diametroFinal()) : BigDecimal.ZERO;

                    UsinagemTue.RodaUsinagem rodaUsinagemDir = new UsinagemTue.RodaUsinagem(
                            eixo.rodaDireita().rodaId(),
                            antesDir,
                            aposDir,
                            remocaoDir,
                            rodaDirRes != null ? rodaDirRes.perfilSelecionado() : "Padrão",
                            rodaDirRes != null && rodaDirRes.condenado(),
                            rodaDirRes != null ? rodaDirRes.motivoCondenacao() : ""
                    );

                    eixosUsinagem.add(new UsinagemTue.EixoUsinagem(
                            eixo.axleId(),
                            eixo.sensor(),
                            rodaUsinagemEsq,
                            rodaUsinagemDir,
                            eixoRes != null && eixoRes.condenado(),
                            eixoRes != null ? eixoRes.motivoCondenacao() : ""
                    ));
                }

                truquesUsinagem.add(new UsinagemTue.TruqueUsinagem(truque.bogieId(), eixosUsinagem));
            }

            carrosUsinagem.add(new UsinagemTue.CarroUsinagem(carro.carId(), truquesUsinagem));
        }

        List<UsinagemTue.AcaoComacItem> acoesComac = resultado.checklistAcoesComac().stream()
                .map(a -> new UsinagemTue.AcaoComacItem(a.eixoId(), a.sistema(), a.acaoNecessaria()))
                .toList();

        UsinagemTue usinagemTue = new UsinagemTue(
                UUID.randomUUID().toString(),
                tue.tueId(),
                usuarioId != null ? usuarioId : "sistema",
                agora,
                "0.1.0",
                carrosUsinagem,
                acoesComac,
                resultado.resumo()
        );

        usinagemTueRepository.save(usinagemTue);

        return resultado;
    }

    private String obterNomePerfil(double sd) {
        if (sd >= 32.55) return "Padrão (32.55mm)";
        if (sd >= 30.97) return "Econômico 1 (30.97mm)";
        if (sd >= 29.38) return "Econômico 2 (29.38mm)";
        return "Econômico 3 (27.79mm)";
    }
}
