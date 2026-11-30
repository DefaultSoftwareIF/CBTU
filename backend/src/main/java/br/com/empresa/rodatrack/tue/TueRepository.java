package br.com.empresa.rodatrack.tue;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface TueRepository extends MongoRepository<Tue, String> {
}