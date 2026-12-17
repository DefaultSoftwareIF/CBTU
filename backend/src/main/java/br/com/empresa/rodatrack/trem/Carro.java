package br.com.empresa.rodatrack.trem;
import java.util.List;

public record Carro(
    int posicao,
    List<Truque> truques
) {
    
}
