package br.com.empresa.rodatrack.trem;

import java.util.List;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("trens")
public record Trem(
        @Id String id,
        String identificacao,
        SituacaoTrem situacao,
        List<Carro> carros){
}