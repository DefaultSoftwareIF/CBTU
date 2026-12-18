package br.com.empresa.rodatrack.trem;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface TremRepository extends MongoRepository<Trem, String> {
    
}
