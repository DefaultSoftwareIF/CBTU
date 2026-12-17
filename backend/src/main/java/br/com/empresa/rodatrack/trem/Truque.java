package br.com.empresa.rodatrack.trem;
import java.util.List;
public record Truque(
    String posicao,
    List<Eixo> eixos)
    {
    
}
