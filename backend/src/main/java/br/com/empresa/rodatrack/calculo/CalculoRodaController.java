package br.com.empresa.rodatrack.calculo;

import br.com.empresa.rodatrack.tue.Tue;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/calculo")
public class CalculoRodaController {

    private final CalculoRodaService calculoService;

    public CalculoRodaController(CalculoRodaService calculoService) {
        this.calculoService = calculoService;
    }

    /** Simula o cálculo sem persistir (apenas preview) */
    @PostMapping("/tue")
    public ResponseEntity<CalculoResultadoDto> calcularTue(@Valid @RequestBody Tue tue, @RequestParam(required = false) List<Double> profundidadeDefeitos) {
        CalculoResultadoDto resultado = calculoService.calcular(tue, profundidadeDefeitos);
        return ResponseEntity.ok(resultado);
    }

    /** Efetiva o cálculo: salva o TUE e gera os registros oficiais de usinagem para cada roda */
    @PostMapping("/tue/efetivar")
    public ResponseEntity<CalculoResultadoDto> efetivarUsinagem(
            @Valid @RequestBody Tue tue,
            @RequestParam(required = false) List<Double> profundidadeDefeitos,
            @RequestParam(defaultValue = "sistema") String usuarioId
    ) {
        CalculoResultadoDto resultado = calculoService.efetivarUsinagem(tue, profundidadeDefeitos, usuarioId);
        return ResponseEntity.status(HttpStatus.CREATED).body(resultado);
    }
}
