package br.com.empresa.rodatrack.usinagem;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface UsinagemTueRepository extends MongoRepository<UsinagemTue, String> {
    List<UsinagemTue> findByTueId(String tueId);
}
